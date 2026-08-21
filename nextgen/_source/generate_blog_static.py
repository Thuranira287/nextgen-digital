#!/usr/bin/env python3
"""
Generates blog.html and one post-<slug>.html per NGDH-authored post, with
content baked directly into the HTML — not fetched by JavaScript. This is
what makes blog content fully crawlable by any search engine or AI crawler,
including ones that don't execute JavaScript, and is why this exists as a
separate build step rather than a client-side fetch.

Run this after publishing a new post or syncing from aitechblogs.netlify.app:

    python3 generate_blog_static.py --api-url https://api.nextgendigitalhub.org/v1

For a local dry run against the bundled fixture instead of a live API:

    python3 generate_blog_static.py --fixture fixtures/sample_blog_fixture.json

In production, wire this into your deploy pipeline — e.g. a scheduled GitHub
Action that runs this script and pushes the regenerated HTML, or a Netlify
build hook triggered by the API right after POST /blog or POST /blog/sync.
The dynamic post.html (fetches by ?slug= at request time) still ships
alongside this as a same-day fallback for posts published since the last
static regeneration — see _redirects.
"""
import argparse
import html
import json
import os
import sys
import urllib.request
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import page, SITE_URL, ORG_NAME, ROOT  # noqa: E402


def fetch_posts(api_url=None, fixture_path=None):
    if fixture_path:
        with open(fixture_path, encoding="utf-8") as f:
            return json.load(f)["posts"]
    url = f"{api_url.rstrip('/')}/blog"
    with urllib.request.urlopen(url, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def esc(s):
    return html.escape(s or "", quote=True)


def fmt_date(iso):
    if not iso:
        return ""
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        return dt.strftime("%b %-d, %Y")
    except ValueError:
        return iso


def post_card_html(post):
    is_external = post.get("source") == "EXTERNAL"
    if is_external:
        href = esc(post["externalUrl"])
        target = ' target="_blank" rel="noopener"'
        arrow = " &#8599;"
        source_label = f' &middot; {esc(post.get("externalSourceName") or "External")}'
    else:
        href = f"post-{esc(post['slug'])}.html"
        target = ""
        arrow = ""
        source_label = ""
    return f"""<article class="card reveal">
      <span class="tag">{esc(post.get('category') or 'Article')}{source_label}</span>
      <h3><a href="{href}"{target}>{esc(post['title'])}{arrow}</a></h3>
      <p>{esc(post['excerpt'])}</p>
      <div class="meta"><span>{fmt_date(post.get('publishedAt'))}</span><span>{esc(post.get('authorName') or '')}</span></div>
    </article>"""


def build_blog_index(posts):
    cards = "\n".join(post_card_html(p) for p in posts) or '<div class="empty-state">No articles published yet — check back soon.</div>'
    content = f"""
<section class="page-hero">
  <div class="wrap">
    <div class="breadcrumb"><a href="index.html">Home</a> / Blog</div>
    <span class="eyebrow">Insights</span>
    <h1>The NextGen Digital Hub Blog</h1>
    <p class="lede">Practical guidance on coding, cybersecurity, AI, and digital life — including posts from our team's technology blog, TechBlog AI.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="grid grid-3">
      {cards}
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap wrap-narrow text-center reveal">
    <span class="eyebrow">Newsletter</span>
    <h2>Get new articles in your inbox</h2>
    <p>We send a digest whenever there's something new — from both this blog and TechBlog AI — plus you can unsubscribe anytime.</p>
    <form class="hero-cta-row" style="justify-content:center;" data-handle data-form-type="newsletter">
      <input type="email" name="email" placeholder="you@email.com" required style="padding:12px 16px;border-radius:999px;border:1px solid var(--line-strong);min-width:260px;background:var(--bg-elevated);color:var(--ink);" />
      <button class="btn btn-primary" type="submit">Subscribe</button>
    </form>
    <div class="form-status" role="status" aria-live="polite" style="margin-top:12px;"></div>
  </div>
</section>
"""
    page(
        "blog.html",
        "Blog — NextGen Digital Hub",
        "Articles on coding, cybersecurity, AI literacy, and digital life from NextGen Digital Hub, including posts from TechBlog AI.",
        content,
    )


def build_post_page(post):
    slug = post["slug"]
    schema = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": post["title"],
        "description": post["excerpt"],
        "datePublished": post.get("publishedAt"),
        "author": {"@type": "Organization", "name": post.get("authorName") or ORG_NAME},
        "publisher": {
            "@type": "Organization",
            "name": ORG_NAME,
            "logo": {"@type": "ImageObject", "url": f"{SITE_URL}/assets/img/logo.png"},
        },
    }
    body = post.get("contentHtml") or f"<p>{esc(post['excerpt'])}</p>"
    content = f"""
<article class="section" style="padding-top:56px;">
  <div class="wrap-narrow">
    <div class="breadcrumb"><a href="index.html">Home</a> / <a href="blog.html">Blog</a> / {esc(post['title'])}</div>
    <span class="eyebrow">{esc(post.get('category') or 'Article')}</span>
    <h1 style="margin-top:14px;">{esc(post['title'])}</h1>
    <div class="muted" style="font-size:13.5px;margin-bottom:32px;">By {esc(post.get('authorName') or 'NextGen Digital Hub Team')} &middot; {fmt_date(post.get('publishedAt'))}</div>
    {body}
  </div>
</article>
"""
    page(
        f"post-{slug}.html",
        f"{post['title']} — NextGen Digital Hub Blog",
        post["excerpt"],
        content,
        current="blog.html",
        schema=schema,
    )


def update_sitemap(posts):
    sitemap_path = os.path.join(ROOT, "sitemap.xml")
    if not os.path.exists(sitemap_path):
        return
    with open(sitemap_path, encoding="utf-8") as f:
        xml = f.read()

    new_entries = []
    for post in posts:
        if post.get("source") == "EXTERNAL":
            continue
        loc = f"{SITE_URL}/post-{post['slug']}.html"
        if loc in xml:
            continue
        new_entries.append(f"  <url><loc>{loc}</loc><changefreq>monthly</changefreq></url>")

    if new_entries:
        xml = xml.replace("</urlset>", "\n".join(new_entries) + "\n</urlset>")
        with open(sitemap_path, "w", encoding="utf-8") as f:
            f.write(xml)
        print(f"Added {len(new_entries)} post URL(s) to sitemap.xml")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-url", help="Base API URL, e.g. https://api.nextgendigitalhub.org/v1")
    parser.add_argument("--fixture", help="Local JSON fixture path, for a dry run without a live API")
    args = parser.parse_args()

    if not args.api_url and not args.fixture:
        parser.error("Pass either --api-url (production) or --fixture (local dry run)")

    posts = fetch_posts(api_url=args.api_url, fixture_path=args.fixture)
    print(f"Fetched {len(posts)} published post(s)")

    build_blog_index(posts)
    ngdh_posts = [p for p in posts if p.get("source") != "EXTERNAL"]
    for post in ngdh_posts:
        build_post_page(post)
    print(f"Generated {len(ngdh_posts)} static post page(s)")

    update_sitemap(posts)


if __name__ == "__main__":
    main()
